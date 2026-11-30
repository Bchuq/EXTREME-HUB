import { NextResponse } from "next/server";

type RawLevel = Record<string, unknown>;
function asRecord(value: unknown): RawLevel {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as RawLevel : {};
}
function firstString(record: RawLevel, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}
function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  for (const key of ["levels", "data", "results", "items"]) {
    const value = root[key];
    if (Array.isArray(value)) return value;
    const nested = asRecord(value);
    for (const nestedKey of ["levels", "data", "results", "items"]) {
      if (Array.isArray(nested[nestedKey])) return nested[nestedKey] as unknown[];
    }
  }
  return [];
}
function normalizeTag(tag: unknown): string | null {
  if (typeof tag === "string") return tag;
  const record = asRecord(tag);
  return firstString(record, ["name", "tag", "title"]);
}
// Keep the AREDL response in Next.js' data cache for 15 minutes.
// The list changes infrequently, so avoid requesting the upstream API on every visit.
export const revalidate = 900;

export async function GET(request: Request) {
  try {
    const forceRefresh = new URL(request.url).searchParams.get("refresh") === "1";
    const response = await fetch("https://api.aredl.net/v2/api/aredl/levels", {
      ...(forceRefresh ? { cache: "no-store" as const } : { next: { revalidate: 900 } }),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return NextResponse.json({ error: `AREDL API 오류 (${response.status})` }, { status: 502 });
    const payload: unknown = await response.json();
    const normalized = extractRows(payload).flatMap((item, index) => {
      const record = asRecord(item);
      const name = firstString(record, ["name", "level_name", "levelName", "title"]);
      if (!name) return [];
      const rawTags = Array.isArray(record.tags) ? record.tags : [];
      const tags = rawTags.map(normalizeTag).filter((tag): tag is string => tag !== null);
      const positionValue = record.position ?? record.rank ?? record.list_position;
      const position = typeof positionValue === "number" ? positionValue :
        typeof positionValue === "string" && Number.isFinite(Number(positionValue)) ? Number(positionValue) : index + 1;
      return [{
        id: firstString(record, ["id", "level_id", "levelId", "levelID"]) ?? String(index + 1),
        name,
        position,
        tags,
        publisher: firstString(record, ["publisher", "publisher_name", "creator"]),
        video: firstString(record, ["video", "video_url", "youtube_url"]),
      }];
    });
    return NextResponse.json(normalized, {
      headers: forceRefresh
        ? { "Cache-Control": "no-store" }
        : { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
    });
  } catch {
    return NextResponse.json({ error: "AREDL 서버에 연결하지 못했습니다." }, { status: 502 });
  }
}
