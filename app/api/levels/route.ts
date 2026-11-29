import { NextResponse } from "next/server";

type RawLevel = Record<string, unknown>;
function asRecord(value: unknown): RawLevel {
  return typeof value === "object" && value !== null ? value as RawLevel : {};
}
function firstString(record: RawLevel, keys: string[]): string {
  for (const key of keys) if (typeof record[key] === "string" || typeof record[key] === "number") return String(record[key]);
  return "";
}
export async function GET() {
  try {
    const response = await fetch("https://api.aredl.net/v2/api/aredl/levels", {
      next: { revalidate: 900 },
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return NextResponse.json({ error: `AREDL API 오류 (${response.status})` }, { status: 502 });
    const payload: unknown = await response.json();
    const root = asRecord(payload);
    const rows = Array.isArray(payload) ? payload : [root.levels, root.data, root.results, root.items].find(Array.isArray) ?? [];
    const normalized = (rows as unknown[]).map((item, index) => {
      const record = asRecord(item);
      const rawTags = record.tags;
      const tags = Array.isArray(rawTags) ? rawTags.filter((tag): tag is string => typeof tag === "string") : [];
      return {
        id: firstString(record, ["id", "level_id", "levelId"]) || String(index),
        name: firstString(record, ["name", "level_name", "levelName"]) || "이름 없는 레벨",
        position: Number.isFinite(Number(record.position ?? record.rank)) ? Number(record.position ?? record.rank) : null,
        tags,
      };
    });
    return NextResponse.json(normalized);
  } catch {
    return NextResponse.json({ error: "AREDL 서버에 연결하지 못했습니다." }, { status: 502 });
  }
}
