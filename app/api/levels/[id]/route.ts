import { NextRequest, NextResponse } from "next/server";

const API = "https://api.aredl.net/v2/api/aredl/levels";
type RecordValue = Record<string, unknown>;
function asRecord(value: unknown): RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as RecordValue : {};
}
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!id) return NextResponse.json({ error: "AREDL 레벨 ID가 필요합니다." }, { status: 400 });
    const response = await fetch(`${API}/${encodeURIComponent(id)}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 900 },
    });
    if (!response.ok) {
      return NextResponse.json({ error: `AREDL 상세 API 오류 (${response.status})` }, { status: 502 });
    }
    const raw: unknown = await response.json();
    const root = asRecord(raw);
    const level = asRecord(root.level ?? root.data ?? raw);

    // Creator relationships are provided by a separate AREDL endpoint on API v2.
    let creators: unknown[] = [];
    const creatorResponse = await fetch(`${API}/${encodeURIComponent(id)}/creators`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (creatorResponse.ok) {
      const creatorPayload: unknown = await creatorResponse.json();
      if (Array.isArray(creatorPayload)) creators = creatorPayload;
      else {
        const creatorRoot = asRecord(creatorPayload);
        const rows = creatorRoot.creators ?? creatorRoot.data ?? creatorRoot.results;
        if (Array.isArray(rows)) creators = rows;
      }
    }
    return NextResponse.json({ level, creators });
  } catch (error) {
    console.error("AREDL level detail error:", error);
    return NextResponse.json({ error: "AREDL 상세정보를 불러오지 못했습니다." }, { status: 502 });
  }
}
